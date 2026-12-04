# Status da auditoria (OpenCode v2.4.2 -> nycode)

Atualizado em 2026-11-30. Branch `docs/opencode-vs-nycode-audit` (worktree `~/source/nycode-audit-opencode`), PR #450
(OPEN, base `main`). Só documentação: nenhum código do Nycode foi alterado por esta auditoria.

## Entregue

### Rodada 1 (2026-11-27 a 2026-11-29; commits `eb3b6704c`, `2a307590e`, `987801d9d`, `4f8605302`)

- `inventario.md` + `inventario/*.md`: os 8809 arquivos de código do OpenCode com dono no Nycode ou "sem equivalente".
- `matriz.md` (41 linhas), `achados/01-20`, `rejeitados.md` (R01-R36), `backlog.md`, `fontes.md`.
- `censo.md` (113 plugins, 64 tools, 10 namespaces, 12 hooks, 122 rotas) e `censo-flags.md` (161 flags).

### Rodada 2 (2026-11-30): lacunas fechadas, correções e leitura

| Item | Antes | Agora | Evidência |
|---|---|---|---|
| Achado 03: onde o OC retira a mensagem | trecho do core não localizado | localizado: cliente (TUI e app) + `revert.stage/commit`; o projetor apaga as linhas | `achados/03-esc-retira-ultima-mensagem.md` |
| MCP com URL com query string (#66036) | não verificado no Nycode | Nycode não afetado (envia o `resource` publicado); reproduzido com o cenário do teste do PR | `verificacoes.md`, V1; `rejeitados.md` R10 |
| Números por execução | nenhum; reconstrução textual | requisição real capturada dos dois lados: OC 6203 tok fixos, Nycode 3115 | V2; `README.md`, Medições |
| Total fixo do OC | ~1426 (errado) | 6203: a reconstrução acertava 413 e 1013, mas omitia 8 tools padrão e o bloco do Code Mode | V2 |
| Comportamento em vários turnos | não observado | truncamento, dica do edit, continuação, breakpoints e requisição de título medidos nos dois | V4; achados 09 e 11; R08 |
| Achado 15 | "MCP em Code Mode" | o bloco do Code Mode existe mesmo sem MCP (2648 tok); `full_codemode` só em build local | `achados/15-code-mode-como-padrao-para-mcp.md` |
| Features experimentais do OC | tratadas como padrão | 8 são flags desligados em release (busca de sessões, memória, skills por MCP, artifacts, watches, máquinas, Code Mode completo, listas de compactação) | achado 14; `censo.md` |
| Base Nycode | `00fed2ae` | `025eaf3be`: 677 refs `arquivo:linha` conferidas; as do Nycode remapeadas por igualdade de conteúdo ou relidas | V3 |
| Achados já entregues por outras auditorias | não sabido | 09 e 14 cobertos atrás de flag; 01 e 06 parciais; os outros abertos | seção "Estado no main" de cada achado; `backlog.md` |
| Linhas inexistentes no clone | 4 refs a linhas que não existem (`system.txt` até a 19 e `max-steps.ts` até a 17; os arquivos têm 16) | corrigidas | V3 |
| Leitura do resto do OC | "lógica sem registro não lida" | 100% dos 5342 arquivos de produção (973.155 linhas) lidos linha a linha e conferidos por selo; 1970 candidatos com veredito | `leitura.md`; `leitura/`; V5, V6 |
| Achados novos da leitura | — | 21 (trabalho em andamento após compactação, B), 22 (afinidade de cache pai/filhos, B), 23 (instruções alteradas como diff, B); R37-R42; R16 complementado (um rejeitado novo que repetia R16 foi fundido nele antes de numerar R42); R29 marcado como duplicata de R24 | `achados/21-*`, `achados/22-*`, `achados/23-*`; `rejeitados.md` |

Gates locais da documentação (2026-11-30, nesta pasta): `oc-refs2.py` exit 0 (V3), `residuo.py` exit 0,
`criterio2.py` exit 0, `check-refs.py` exit 0, `markdownlint-cli2` com `scripts/ci/markdownlint.jsonc` limpo. CI do
PR #450 no commit `52680eadc`: 15 checks verdes, nenhum vermelho.

## Pendente

- Merge do PR #450: decisão do dono.
- Implementação: nenhum achado foi implementado por esta auditoria; ordem e estado no main em `backlog.md`.

## Lacunas que permanecem

- Custos dos achados B são estimativas até o eval de cada um (inerente: o eval é parte da implementação de cada achado,
  descrito no próprio achado).
- Faixas de linha dos candidatos em `leitura/` são as dos workers (estimadas); cada achado e rejeitado cita linhas
  conferidas pela sessão principal (V3).
