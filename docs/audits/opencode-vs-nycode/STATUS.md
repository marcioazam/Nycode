# Status da auditoria (OpenCode v2.4.2 -> nycode)

Atualizado em 2026-11-30. Branch `docs/opencode-vs-nycode-audit` (worktree `~/source/nycode-audit-opencode`), PR #450
(OPEN, base `main`). Só documentação: nenhum código do nycode foi alterado por esta auditoria.

## Entregue

### Rodada 1 (2026-11-27 a 2026-11-29; commits `eb3b6704c`, `2a307590e`, `987801d9d`, `4f8605302`)

- `inventario.md` + `inventario/*.md`: os 8809 arquivos de código do OpenCode com dono no nycode ou "sem equivalente".
- `matriz.md` (41 linhas), `achados/01-20` (6 A, 14 B), `rejeitados.md` (36 C), `backlog.md`, `fontes.md`.
- `censo.md` (113 plugins, 64 tools, 10 namespaces, 12 hooks, 122 rotas) e `censo-flags.md` (161 flags).

### Rodada 2 (2026-11-30): lacunas fechadas e correções

| Item | Antes | Agora | Evidência |
|---|---|---|---|
| Achado 03: onde o OC retira a mensagem | trecho do core não localizado | localizado: cliente (TUI e app) + `revert.stage/commit`; o projetor apaga as linhas | `achados/03-esc-retira-ultima-mensagem.md` |
| MCP com URL com query string (#66036) | não verificado no nycode | nycode não afetado (envia o `resource` publicado); reproduzido com o cenário do teste do PR | `verificacoes.md`, V1; `rejeitados.md` R10 |
| Números por execução | nenhum; reconstrução textual | requisição real capturada dos dois lados: OC 6203 tok fixos, nycode 3115 | `verificacoes.md`, V2; `README.md`, Medições |
| Total fixo do OC | ~1426 (errado) | 6203: a reconstrução acertava 413 e 1013, mas omitia 8 tools padrão e o bloco do Code Mode | idem |
| Achado 15 | "MCP em Code Mode" | o bloco do Code Mode existe mesmo sem MCP (2648 tok); `full_codemode` só em build local | `achados/15-code-mode-como-padrao-para-mcp.md` |
| Base nycode | `00fed2ae` | `025eaf3be`: 607 refs `arquivo:linha` conferidas, 199 do nycode remapeadas por igualdade de conteúdo | `verificacoes.md`, V3 |
| Achados já entregues por outras auditorias | não sabido | 09 e 14 cobertos atrás de flag; 01 e 06 parciais; 16 abertos | seção "Estado no main" de cada achado; `backlog.md` |
| Linhas inexistentes no clone | 4 refs a linhas que não existem (`system.txt` até a 19 e `max-steps.ts` até a 17; os arquivos têm 16) | corrigidas | V3 |

## Pendente

- Leitura integral do código de produção do OC (5342 arquivos, 973 mil linhas): ver `leitura.md`.
- Merge do PR #450: decisão do dono.
- Implementação: nenhum achado foi implementado por esta auditoria; ordem e estado no main em `backlog.md`.

## Lacunas que permanecem

- Custos dos achados B são estimativas até o eval de cada um (inerente: o eval é parte da implementação).
