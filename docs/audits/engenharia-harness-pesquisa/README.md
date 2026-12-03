# Engenharia de harness: pesquisa x Nycode (custo x benefício)

Data: 2026-12-01. O retrato do código é o da `main` em `a563d0a25`.

## Estado

O backlog abaixo é o ponto de partida. O que foi decidido depois está em três documentos:

- [fontes-web.md](fontes-web.md): cada claim lido na origem, com URL, e as correções aos três relatórios.
- [medicao.md](medicao.md): a medição nas 548 sessões reais dos últimos 30 dias e nos diffs guardados do bench.
- [plano.md](plano.md): a decisão por item, as unidades de implementação e o estado de cada uma.

Resumo: dos 10 itens, 7 saíram pela medição ou pela pesquisa, 2 já existiam e 1 foi implementado (o aviso de troca de modelo). A medição trouxe um item que não estava no backlog e também foi implementado: `run wait` repetido na sessão principal. As duas implementações ficam fora da `main` até terem ganho medido (`plano.md`, "Entrega"); o que entra na `main` com estes registros é o teste do rearme das regras após compactação.

De "Fontes" em diante o texto é o retrato de 2026-12-01 e não foi reescrito. Depois dele, três coisas mudaram: a auditoria de economia (ECON, PR #484) entrou na `main`; a suíte de sessão longa que o texto dá como faltando passou a existir (`s10`, ADR-0015); e a seção "Próximas fases" foi substituída pelo que `plano.md` registra.

## Fontes

Três relatórios de deep search em `fontes/`: `claude-deep-search.md`, `gpt-deep-search.md` e `gemini-deep-search.md`. O do Gemini é uma linha só; leia com `fold -w 4000`.

São relatórios de pesquisa, não medições. Muitos números são claim de fornecedor ou não têm fonte; o Gemini é o caso mais frequente. Nenhum número foi reconferido em fonte primária nesta etapa; a fase de pesquisa web faz isso.

## Método

Uma lane read-only por fonte. Cada lane extraiu as recomendações e conferiu o estado no código com `rg` e leitura, na worktree em `origin/main`.

Siglas das auditorias que já cobrem parte dos itens (não duplicar):
- **ECON**: `economia-contexto-2026-12-01`, PR #484, branch `feat/context-economy`.
- **QUAL**: `qualidade-harness-2026-12-01`.

IDs por fonte: C-nn (Claude), G-nn (GPT), M-nn (Gemini).

**Fato.** A maior parte do que os três relatórios chamam de P0/P1 já existe no Nycode, muitas vezes atrás de flag desligada. O gargalo não é mecanismo, é medição: falta a suíte de sessão longa (ECON F-02/A3), e sem ela as flags de economia não podem ser ligadas com prova de ganho.

## Já coberto (não duplicar)

| Tema | IDs | Dono |
|:-|:-|:-|
| Prefixo estável, quebras de cache | C-01, G-02, M-01 | ECON A6 |
| Poda/mascaramento em lote cache-aware | C-03, G-03, M-02, M-03 | ECON A5/A7 (confirmar critério de break-even) |
| Tool search / MCP diferido, codemode | C-02, C-05, G-16, M-07, M-08 | existe; ECON A10 |
| Prefixo fixo / AGENTS.md enxuto | C-07, G-01 | ECON A9 |
| Completion-gate lendo evidência | C-08, G-06, M-13 | QUAL B1 |
| Suíte de sessão longa, métricas por tarefa | C-18, G-12, G-13 | ECON A2/A3 |
| Retenção de cache OpenAI 24h | C-21 | ECON A11 |
| Truncagem com spill, retry, process kill, fencing, paralelismo, LSP pós-edição | C-04, C-25, M-04, M-12, M-16, M-20..M-22, G-17 | existe |

## Backlog novo (não coberto), ordenado por benefício/custo

| # | Item | IDs | Estado no código | Custo | Medição antes de ligar |
|:-|:-|:-|:-|:-:|:-|
| 1 | Ligar `loopGuard`; escada alerta→bloqueio só se o bench pedir | C-09, G-14, M-15 | `core/settings-defaults.ts:104` off; `turn-guards.ts` só lembra | P | Contar nas sessões reais sequências ≥3 chamadas idênticas e o custo delas; A/B na suíte longa: US$/acerto, abortos indevidos |
| 2 | Effort adaptativo (sandwich + escalada após 2 falhas) | C-16, G-04, M-14 | `extensions/effort-sandwich` off, só headless; spec `docs/specs/0009` | P–M | A/B `high` fixo x `medium`+escalada: US$/acerto, tokens de saída, Resolved@1 por faixa de dificuldade |
| 3 | Ligar `editMissHint` | C-11, M-11 | off em `core/settings-defaults.ts:126`; `core/tools/edit-miss-hint.ts` | P | Taxa de `oldText not found` seguida de `read`; ligar só se ≥ ~2% dos edits |
| 4 | Métricas de retrieval: `files_read`, Recall@K, bytes por ferramenta | G-21 | falta em `bench/metrics` | P | Pré-requisito de 6 e 9; aceite: relatório sem dado ausente |
| 5 | Aviso de troca de modelo na thread (derruba cache) | M-10 | não há | P | Contar trocas e escrita de cache causada (`scripts/context-cost-stats.ts`) |
| 6 | Diagnóstico de subagentes de leitura x escrita | G-08 | `subagentForkContext: false` | P | Classificar os 1.376 subagentes de 14 dias; A/B Explore x busca direta só se leitura > ~30% do custo |
| 7 | Teste de regra obedecida após compactação | M-05, C-06 | `core/compaction/post-compact.ts:12,147` reinjeta | P | Violações de regra por 100 turnos na `s10` |
| 8 | Determinismo do prefixo no `/resume` | C-17 | não verificado | P | Comparar bytes do prefixo antes e depois do resume |
| 9 | Proteção de arquivos de teste contra edição | C-12 | falta | M | Contar edições em testes ocultos no bench (`bench/suites.toml`) |
| 10 | Escalonamento de modelo por falha / cascata | C-15, G-05 | só tiers de subagente | G | Só A/B; conflita com a regra "só o orquestrador decide" |

## Rejeitado (com motivo)

| Item | IDs | Motivo |
|:-|:-|:-|
| Ligar a edição por âncora de hash (existe como extensão opcional, `extensions/hashline-edit`) | C-11, M-11 | evidência contraditória; ganho citado vem de modelos fracos |
| Embeddings / retrieval híbrido | G-11 | custo de índice; sem prova no workload |
| Repo map (PageRank), grafo próprio | G-09, M-18 | codegraph via CLI e LSP já existem; reavaliar após item 4 |
| Compressor de CLI estilo RTK | M-09 | teto de 6,7% medido pela ECON; risco de perda |
| Batch/flex API em evals | C-19 | gasto de bench pequeno; OAuth |
| Best-of-n, architect/editor, classificador de complexidade | C-24, G-18, G-07 | custo n× ou chamada extra |
| Gate de slopsquatting, sandbox/Cedar/DBOS/NHI | C-13, G-20 | segurança, fora do objetivo custo x benefício |
| Métrica de execução válida, poucas ferramentas | C-20, C-22 | ganho pequeno ou já atendido |

## Próximas fases

1. Pesquisa web por item do backlog, com fonte primária. Resultado em `fontes-web.md`.
2. Plano em ondas (`plano.md`). Itens P (1, 3, 4, 5, 7, 8) em paralelo; flags novas desligadas por padrão.
3. Verificação única e A/B no bench (RUNBOOK; só Nycode contra as referências guardadas). Merge só com ganho medido e sem perda de acerto.

Dependência dura: os itens 1, 2 e 7 precisam da suíte longa (ECON A3) para serem medidos.
